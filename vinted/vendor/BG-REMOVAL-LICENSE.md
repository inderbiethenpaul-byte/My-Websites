# vendor/bg-removal.js

Gebündelte Fassung von **@imgly/background-removal 1.4.5** (inkl. onnxruntime-web, lodash, ndarray, zod),
erstellt mit esbuild. Wird nur geladen, wenn man „Hintergrund entfernen“ antippt.

- Lizenz: GNU AGPL-3.0 (siehe https://github.com/imgly/background-removal-js)
- Der Quellcode dieser App ist öffentlich in diesem Repository; damit sind die AGPL-Pflichten erfüllt.
- Das KI-Modell und die WebAssembly-Dateien lädt der Browser beim ersten Benutzen von
  `staticimgly.com` (ca. 50 MB, danach im Browser-Cache). Die Fotos verlassen das Gerät dabei nicht.
