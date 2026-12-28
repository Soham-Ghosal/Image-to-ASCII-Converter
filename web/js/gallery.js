/*!
 * ASCII.CORE - Curated Reference Samples Gallery & CORS-safe Asset Loader.
 * Provides local bundled architectural/cyberpunk presets with automatic canvas fallbacks.
 */
(function (root, factory) {
  root.AsciiGallery = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const FILTERS = Object.freeze([
    { id: "all", label: "ALL" },
    { id: "architecture", label: "ARCHITECTURE" },
    { id: "cyberpunk", label: "CYBERPUNK" },
    { id: "portraits", label: "PORTRAITS" },
    { id: "geometric", label: "GEOMETRIC" },
  ]);

  const ITEMS = Object.freeze([
    {
      id: "athenia-villa",
      hotkey: "1",
      title: "Athenia Villa",
      tag: "ARCHITECTURE",
      categories: ["architecture"],
      url: "assets/samples/athenia-villa.jpg",
      filename: "athenia-villa.jpg",
      alt: "White modernist cantilevered concrete and glass villa on dark coastal cliffs",
    },
    {
      id: "neo-tokyo-rain",
      hotkey: "2",
      title: "Neo-Tokyo Rain",
      tag: "CYBERPUNK",
      categories: ["cyberpunk"],
      url: "assets/samples/neo-tokyo-rain.jpg",
      filename: "neo-tokyo-rain.jpg",
      alt: "Rain-soaked cyberpunk alley with electric cyan and amber reflections",
    },
    {
      id: "cybernetic-portrait",
      hotkey: "3",
      title: "Cybernetic Portrait",
      tag: "PORTRAITS",
      categories: ["portraits"],
      url: "assets/samples/cybernetic-portrait.jpg",
      filename: "cybernetic-portrait.jpg",
      alt: "High-contrast studio profile silhouette with glass visor and cyan rim light",
    },
    {
      id: "brutalist-monolith",
      hotkey: "4",
      title: "Brutalist Monolith",
      tag: "GEOMETRIC",
      categories: ["geometric"],
      url: "assets/samples/brutalist-monolith.jpg",
      filename: "brutalist-monolith.jpg",
      alt: "Sharp monolithic concrete geometry with deep architectural shadows",
    },
    {
      id: "retro-hardware",
      hotkey: "5",
      title: "Retro Hardware",
      tag: "CYBERPUNK · GEO",
      categories: ["cyberpunk", "geometric"],
      url: "assets/samples/retro-hardware.jpg",
      filename: "retro-hardware.jpg",
      alt: "Macro analog modular synthesizer with brass dials and glowing cyan LEDs",
    },
    {
      id: "twilight-skyline",
      hotkey: "6",
      title: "Twilight Skyline",
      tag: "ARCHITECTURE",
      categories: ["architecture"],
      url: "assets/samples/twilight-skyline.jpg",
      filename: "twilight-skyline.jpg",
      alt: "High-contrast twilight glass skyscraper skyline reflected in calm water",
    },
  ]);

  function getById(id) {
    return ITEMS.find((item) => item.id === id) || null;
  }

  function getByHotkey(key) {
    return ITEMS.find((item) => item.hotkey === String(key)) || null;
  }

  function filterItems(filterId) {
    if (!filterId || filterId === "all") return ITEMS.slice();
    return ITEMS.filter((item) => item.categories.includes(filterId));
  }

  /**
   * High-contrast procedural architectural canvas fallback.
   * Ensures thumbnails and preset loads never break or taint canvas if an asset is unreachable.
   */
  function makeFallbackCanvas(id) {
    const W = 900;
    const H = 600;
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const g = c.getContext("2d");

    // Obsidian base
    g.fillStyle = "#060708";
    g.fillRect(0, 0, W, H);

    if (id === "athenia-villa") {
      const sky = g.createLinearGradient(0, 0, 0, H * 0.65);
      sky.addColorStop(0, "#0C3342");
      sky.addColorStop(1, "#1FA4CE");
      g.fillStyle = sky;
      g.fillRect(0, 0, W, H * 0.62);
      g.fillStyle = "#EFF3F5";
      g.fillRect(140, 150, 560, 180);
      g.fillStyle = "#0B0E11";
      g.fillRect(180, 185, 220, 110);
      g.fillRect(440, 185, 210, 110);
      g.fillStyle = "#161C20";
      g.beginPath();
      g.moveTo(0, 330);
      g.lineTo(900, 330);
      g.lineTo(900, 600);
      g.lineTo(0, 600);
      g.fill();
    } else if (id === "neo-tokyo-rain") {
      const bg = g.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#060708");
      bg.addColorStop(1, "#0C3342");
      g.fillStyle = bg;
      g.fillRect(0, 0, W, H);
      g.strokeStyle = "#2DD4F7";
      g.lineWidth = 10;
      g.strokeRect(210, 90, 110, 260);
      g.strokeStyle = "#CBB282";
      g.strokeRect(580, 120, 100, 220);
      for (let y = 390; y < 580; y += 16) {
        g.fillStyle = y % 32 === 0 ? "rgba(45,212,247,0.45)" : "rgba(203,178,130,0.45)";
        g.fillRect(280, y, 340, 5);
      }
    } else if (id === "cybernetic-portrait") {
      const rim = g.createRadialGradient(540, 290, 40, 460, 300, 260);
      rim.addColorStop(0, "#2DD4F7");
      rim.addColorStop(0.55, "#0C3342");
      rim.addColorStop(1, "#060708");
      g.fillStyle = rim;
      g.fillRect(0, 0, W, H);
      g.fillStyle = "#0B0E11";
      g.beginPath();
      g.arc(450, 250, 130, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "#CBB282";
      g.lineWidth = 8;
      g.stroke();
      g.fillStyle = "rgba(45,212,247,0.7)";
      g.fillRect(450, 215, 130, 36);
    } else if (id === "brutalist-monolith") {
      g.fillStyle = "#11161A";
      g.fillRect(0, 0, W, H);
      g.fillStyle = "#D8DFE4";
      g.beginPath();
      g.moveTo(120, 600);
      g.lineTo(360, 90);
      g.lineTo(660, 90);
      g.lineTo(820, 600);
      g.closePath();
      g.fill();
      g.fillStyle = "#060708";
      g.beginPath();
      g.moveTo(360, 90);
      g.lineTo(500, 600);
      g.lineTo(220, 600);
      g.closePath();
      g.fill();
    } else if (id === "retro-hardware") {
      g.fillStyle = "#0B0E11";
      g.fillRect(0, 0, W, H);
      g.strokeStyle = "#222A2F";
      g.lineWidth = 3;
      for (let x = 150; x <= 750; x += 150) {
        for (let y = 150; y <= 450; y += 150) {
          g.beginPath();
          g.arc(x, y, 48, 0, Math.PI * 2);
          g.fillStyle = "#CBB282";
          g.fill();
          g.beginPath();
          g.arc(x, y, 30, 0, Math.PI * 2);
          g.fillStyle = "#11161A";
          g.fill();
          g.beginPath();
          g.arc(x + 48, y - 48, 7, 0, Math.PI * 2);
          g.fillStyle = "#2DD4F7";
          g.fill();
        }
      }
    } else {
      const dusk = g.createLinearGradient(0, 0, 0, H);
      dusk.addColorStop(0, "#0C3342");
      dusk.addColorStop(0.65, "#11161A");
      dusk.addColorStop(1, "#060708");
      g.fillStyle = dusk;
      g.fillRect(0, 0, W, H);
      const towers = [[90, 220, 90], [200, 140, 100], [330, 80, 110], [470, 170, 95], [590, 110, 115], [730, 200, 85]];
      for (const [x, y, w] of towers) {
        g.fillStyle = "#0B0E11";
        g.fillRect(x, y, w, 410 - y);
        g.strokeStyle = "#CBB282";
        g.lineWidth = 2;
        g.strokeRect(x, y, w, 410 - y);
        for (let wy = y + 18; wy < 395; wy += 22) {
          g.fillStyle = wy % 44 === 0 ? "#2DD4F7" : "#D8BF8E";
          g.fillRect(x + 12, wy, w - 24, 6);
        }
      }
    }
    return c;
  }

  function makeFallbackDataUrl(id) {
    return makeFallbackCanvas(id).toDataURL("image/jpeg", 0.88);
  }

  function canvasToBlob(canvas) {
    return new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), "image/jpeg", 0.9);
    });
  }

  /**
   * Fetch a preset as a real File (CORS-safe, AbortController-aware) so it flows through
   * the exact same client upload/decode pipeline as a user-selected file.
   */
  async function loadPresetAsFile(preset, signal) {
    try {
      const res = await fetch(preset.url, { mode: "cors", signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      if (signal && signal.aborted) {
        const err = new DOMException("Aborted", "AbortError");
        throw err;
      }
      return new File([blob], preset.filename, { type: blob.type || "image/jpeg" });
    } catch (err) {
      if (err && err.name === "AbortError") throw err;
      // Seamless local procedural fallback (never breaks or throws tainted-canvas error)
      const fallbackCanvas = makeFallbackCanvas(preset.id);
      const blob = await canvasToBlob(fallbackCanvas);
      return new File([blob], preset.filename, { type: "image/jpeg" });
    }
  }

  return {
    FILTERS,
    ITEMS,
    getById,
    getByHotkey,
    filterItems,
    makeFallbackCanvas,
    makeFallbackDataUrl,
    loadPresetAsFile,
  };
});
