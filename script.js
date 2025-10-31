const baseColorInput = document.getElementById("baseColor");
const schemeTypeSelect = document.getElementById("schemeType");
const colorCountSelect = document.getElementById("colorCount");
const colorPalette = document.getElementById("colorPalette");
const btnGet = document.getElementById("getScheme");
const btnRandom = document.getElementById("randomize");
const btnCopyAll = document.getElementById("copyAll");
const btnSave = document.getElementById("saveImage");

btnGet.addEventListener("click", generateScheme);
btnRandom.addEventListener("click", randomizeScheme);
btnSave.addEventListener("click", savePaletteAsImage);
btnCopyAll.addEventListener("click", copyAllColors);

const themeColorInput = document.getElementById("themeColor");

themeColorInput.addEventListener("input", (e) => {
  const color = e.target.value;
  // CSS Variablen setzen
  document.documentElement.style.setProperty("--theme-color", color);
});

generateScheme(); // initial

// --- Fetch mit Timeout ---
async function fetchWithTimeout(url, timeout = 5000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

// --- Generate Color Scheme ---
async function generateScheme() {
  if (btnGet.disabled) return;
  const baseColor = baseColorInput.value.substring(1);
  const schemeType = schemeTypeSelect.value;
  const colorCount = colorCountSelect.value;

  const url = `https://www.thecolorapi.com/scheme?hex=${baseColor}&mode=${schemeType}&count=${colorCount}`;
  const proxyUrl = `https://api.allorigins.win/get?url=${encodeURIComponent(url)}`;

  setButtonsLoading(true);

  try {
    const res = await fetchWithTimeout(proxyUrl, 5000);
    if (!res.ok) throw new Error(`Proxy error: ${res.status}`);
    const wrapper = await res.json();
    const result = JSON.parse(wrapper.contents);
    renderPalette(result.colors);
  } catch (err) {
    console.error("Error fetching color scheme:", err);
    showTempMessage("Proxy down → lokale Zufallspalette", 2000);

    const colors = Array.from({ length: colorCount }, () => ({
      hex: { value: `#${Math.floor(Math.random() * 16777215).toString(16).padStart(6, "0")}` },
      name: { value: "Random" },
    }));
    renderPalette(colors);
  } finally {
    setButtonsLoading(false);
  }
}

// --- Render Palette (DOM-Optimiert) ---
function renderPalette(colors) {
  colorPalette.replaceChildren(); // schneller als innerHTML = ""
  
  const fragment = document.createDocumentFragment();
  colors.forEach((color, i) => {
    const div = document.createElement("div");
    div.className = "color-block";
    div.style.background = color.hex.value;
    div.style.animationDelay = `${i * 0.08}s`;

    const info = document.createElement("div");
    info.className = "color-info";

    const nameEl = document.createElement("div");
    nameEl.className = "color-name";
    nameEl.textContent = color.name.value;

    const codeEl = document.createElement("div");
    codeEl.className = "color-code";
    codeEl.textContent = color.hex.value;

    info.appendChild(nameEl);
    info.appendChild(codeEl);
    div.appendChild(info);

    div.addEventListener("click", () => {
      navigator.clipboard.writeText(color.hex.value).then(() => {
        const prev = codeEl.textContent;
        codeEl.textContent = "Copied!";
        setTimeout(() => (codeEl.textContent = prev), 800);
      });
    });

    fragment.appendChild(div);
  });

  colorPalette.appendChild(fragment);
}

// --- Randomize (Performance & Stabilität) ---
function randomizeScheme() {
  if (btnGet.disabled) return; // blockiert Klicks während Loading

  const oldColor = baseColorInput.value.toLowerCase();
  const oldTypeIndex = schemeTypeSelect.selectedIndex;
  const oldCount = colorCountSelect.value;

  let newColor = `#${Math.floor(Math.random() * 16777215).toString(16).padStart(6, "0")}`;
  let newTypeIndex = Math.floor(Math.random() * schemeTypeSelect.options.length);
  let newCount = 3 + Math.floor(Math.random() * 3); // 3..5

  if (newColor.toLowerCase() === oldColor && newTypeIndex === oldTypeIndex && String(newCount) === oldCount) {
    const forced = (parseInt(oldColor.replace("#", ""), 16) ^ 0x10101).toString(16).padStart(6, "0");
    newColor = `#${forced}`;
  }

  baseColorInput.value = newColor;
  schemeTypeSelect.selectedIndex = newTypeIndex;
  colorCountSelect.value = String(newCount);

  generateScheme();
}

// --- Copy All ---
function copyAllColors() {
  const hexCodes = [...colorPalette.querySelectorAll(".color-code")].map(el => el.textContent);
  if (!hexCodes.length) {
    showTempMessage("Keine Farben zum Kopieren.", 1200);
    return;
  }
  navigator.clipboard.writeText(hexCodes.join("\n")).then(() => {
    const orig = btnCopyAll.textContent;
    btnCopyAll.textContent = "✅ Copied!";
    setTimeout(() => (btnCopyAll.textContent = orig), 1000);
  });
}

// --- Save Image ---
function savePaletteAsImage() {
  // temporär Palette klonen, ohne Animationen
  const clone = colorPalette.cloneNode(true);
  clone.style.display = "flex"; // sicherstellen, dass Flexbox korrekt gerendert wird
  clone.querySelectorAll(".color-block").forEach(block => {
    block.style.opacity = "1";       // Animation weg
    block.style.transform = "none";  // Animation weg
  });

  // Container für Screenshot
  const container = document.createElement("div");
  container.style.backgroundColor = "#1e1e1e";
  container.style.display = "flex";
  container.style.gap = "5px";
  container.appendChild(clone);
  document.body.appendChild(container);

  html2canvas(clone, { backgroundColor: "#1e1e1e", scale: 2 }).then(canvas => {
    const link = document.createElement("a");
    link.download = "color_palette.png";
    link.href = canvas.toDataURL("image/png");
    link.click();
    container.remove(); // aufräumen
  }).catch(err => {
    console.error("Fehler beim Speichern:", err);
    container.remove();
    showTempMessage("Speichern fehlgeschlagen!", 1400);
  });
}


// --- UI Helpers ---
function setButtonsLoading(isLoading) {
  [btnGet, btnRandom, btnCopyAll, btnSave].forEach(b => b.disabled = isLoading);
  btnGet.textContent = isLoading ? "Loading..." : "Get Scheme";
}

function showTempMessage(text, ms = 1400) {
  const toast = document.createElement("div");
  toast.textContent = text;
  toast.style.position = "fixed";
  toast.style.bottom = "20px";
  toast.style.left = "50%";
  toast.style.transform = "translateX(-50%)";
  toast.style.background = "rgba(0,0,0,0.8)";
  toast.style.color = "#fff";
  toast.style.padding = "8px 14px";
  toast.style.borderRadius = "6px";
  toast.style.zIndex = 9999;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), ms);
}
