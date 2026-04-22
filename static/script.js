/* ═══════════════════════════════════════════════════════════
   PlantGuard AI — Frontend Logic
   Drag & drop, API calls, result rendering, history
   ═══════════════════════════════════════════════════════════ */

// ── Disease descriptions (bonus: explication visuelle) ──
const DISEASE_INFO = {
    "Apple___Cedar_apple_rust":
        "La rouille du cèdre-pommier se manifeste par des taches orange vif sur la face supérieure des feuilles. Traitement : fongicides à base de myclobutanil, supprimer les cèdres infectés à proximité.",
    "Corn_(maize)___Common_rust_":
        "La rouille commune du maïs produit des pustules orangées sur les deux faces des feuilles. Traitement : variétés résistantes, fongicides foliaires si détection précoce.",
    "Grape___Black_rot":
        "La pourriture noire du raisin cause des taches brunes circulaires avec un bord foncé sur les feuilles et les fruits. Traitement : fongicides préventifs, taille pour améliorer la circulation d'air.",
    "Potato___Early_blight":
        "L'alternariose de la pomme de terre présente des anneaux concentriques bruns (aspect « cible ») sur les feuilles. Traitement : rotation des cultures, fongicides à base de chlorothalonil.",
    "Tomato___Tomato_Yellow_Leaf_Curl_Virus":
        "Le TYLCV provoque un enroulement et un jaunissement intense des feuilles de tomate. Transmission par l'aleurode (mouche blanche). Traitement : variétés résistantes, contrôle des insectes vecteurs.",
};

// ── State ──
let currentFile = null;
const history = [];
const MAX_HISTORY = 5;

// ── DOM Elements ──
const dropZone = document.getElementById("drop-zone");
const fileInput = document.getElementById("file-input");
const errorMsg = document.getElementById("error-msg");
const previewSection = document.getElementById("preview-section");
const previewImg = document.getElementById("preview-img");
const analyzeBtn = document.getElementById("analyze-btn");
const resetBtn = document.getElementById("reset-btn");
const loadingSection = document.getElementById("loading-section");
const resultsSection = document.getElementById("results-section");
const uploadSection = document.getElementById("upload-section");
const historySection = document.getElementById("history-section");
const historyList = document.getElementById("history-list");
const examplesGrid = document.getElementById("examples-grid");
const examplesEmpty = document.getElementById("examples-empty");

// ── Drag & Drop ──
["dragenter", "dragover"].forEach((evt) => {
    dropZone.addEventListener(evt, (e) => {
        e.preventDefault();
        e.stopPropagation();
        dropZone.classList.add("drop-zone--active");
    });
});

["dragleave", "drop"].forEach((evt) => {
    dropZone.addEventListener(evt, (e) => {
        e.preventDefault();
        e.stopPropagation();
        dropZone.classList.remove("drop-zone--active");
    });
});

dropZone.addEventListener("drop", (e) => {
    const files = e.dataTransfer.files;
    if (files.length > 0) handleFile(files[0]);
});

dropZone.addEventListener("click", () => fileInput.click());
dropZone.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        fileInput.click();
    }
});

fileInput.addEventListener("change", () => {
    if (fileInput.files.length > 0) handleFile(fileInput.files[0]);
});

// ── File Handling ──
function handleFile(file) {
    hideError();
    const validTypes = ["image/jpeg", "image/png", "image/webp", "image/bmp"];
    if (!validTypes.includes(file.type)) {
        showError("Format non supporté. Utilisez JPG, PNG ou WebP.");
        return;
    }
    if (file.size > 10 * 1024 * 1024) {
        showError("Fichier trop volumineux (max 10 Mo).");
        return;
    }
    currentFile = file;
    const reader = new FileReader();
    reader.onload = (e) => {
        previewImg.src = e.target.result;
        showPreview();
    };
    reader.readAsDataURL(file);
}

function showPreview() {
    uploadSection.querySelector(".drop-zone").style.display = "none";
    previewSection.hidden = false;
    resultsSection.hidden = true;
    loadingSection.hidden = true;
}

function resetUI() {
    currentFile = null;
    fileInput.value = "";
    previewImg.src = "";
    previewSection.hidden = true;
    resultsSection.hidden = true;
    loadingSection.hidden = true;
    uploadSection.querySelector(".drop-zone").style.display = "";
    hideError();
}

resetBtn.addEventListener("click", resetUI);

// ── Analyze Button ──
analyzeBtn.addEventListener("click", async () => {
    if (!currentFile) return;
    await runPrediction(currentFile);
});

async function runPrediction(file) {
    // Show loading
    previewSection.hidden = true;
    loadingSection.hidden = false;
    resultsSection.hidden = true;
    hideError();

    const formData = new FormData();
    formData.append("image", file);

    try {
        const res = await fetch("/predict", { method: "POST", body: formData });
        const data = await res.json();

        loadingSection.hidden = true;

        if (!data.success) {
            showError(data.error || "Erreur inconnue.");
            previewSection.hidden = false;
            return;
        }

        renderResults(data);
        addToHistory(data);

    } catch (err) {
        loadingSection.hidden = true;
        previewSection.hidden = false;
        showError("Erreur de connexion au serveur. Vérifiez que Flask est lancé.");
        console.error(err);
    }
}

// ── Render Results ──
function renderResults(data) {
    resultsSection.hidden = false;
    previewSection.hidden = false;

    // Top prediction
    document.getElementById("result-emoji").textContent = data.top_emoji;
    document.getElementById("result-class").textContent = data.top_class;

    const badge = document.getElementById("status-badge");
    if (data.is_healthy) {
        badge.textContent = "✅ Saine";
        badge.className = "status-badge status-badge--healthy";
    } else {
        badge.textContent = "⚠️ Malade";
        badge.className = "status-badge status-badge--diseased";
    }

    // Confidence
    const confPct = (data.confidence * 100).toFixed(1);
    document.getElementById("confidence-value").textContent = confPct + "%";
    const confBar = document.getElementById("confidence-bar");
    confBar.className = "confidence-bar" + (data.is_healthy ? "" : " confidence-bar--diseased");
    confBar.style.width = "0%";
    requestAnimationFrame(() => {
        requestAnimationFrame(() => {
            confBar.style.width = confPct + "%";
        });
    });

    // Disease info
    const diseaseInfo = document.getElementById("disease-info");
    const diseaseDesc = document.getElementById("disease-description");
    const topClass = data.predictions[0].class;
    if (!data.is_healthy && DISEASE_INFO[topClass]) {
        diseaseDesc.textContent = DISEASE_INFO[topClass];
        diseaseInfo.hidden = false;
    } else {
        diseaseInfo.hidden = true;
    }

    // Inference time
    document.getElementById("inference-time").textContent = data.inference_time_ms + " ms";

    // All probability bars
    const barsContainer = document.getElementById("prob-bars");
    barsContainer.innerHTML = "";

    data.predictions.forEach((pred, i) => {
        const pct = (pred.probability * 100).toFixed(1);
        const barClass = pred.is_healthy ? "prob-bar--healthy" : "prob-bar--diseased";

        const row = document.createElement("div");
        row.className = "prob-row";
        row.innerHTML = `
            <div>
                <div class="prob-label">
                    <span class="prob-label-emoji">${pred.emoji}</span>
                    <span>${pred.label_fr}</span>
                </div>
                <div class="prob-bar-wrap">
                    <div class="prob-bar ${barClass}" style="width: 0%"></div>
                </div>
            </div>
            <span class="prob-value">${pct}%</span>
        `;
        barsContainer.appendChild(row);

        // Animate bar
        const bar = row.querySelector(".prob-bar");
        setTimeout(() => {
            bar.style.width = pct + "%";
        }, 80 + i * 60);
    });

    // Scroll to results
    resultsSection.scrollIntoView({ behavior: "smooth", block: "start" });
}

// ── History ──
function addToHistory(data) {
    const entry = {
        emoji: data.top_emoji,
        label: data.top_class,
        confidence: (data.confidence * 100).toFixed(1),
        is_healthy: data.is_healthy,
        time: new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }),
    };

    history.unshift(entry);
    if (history.length > MAX_HISTORY) history.pop();

    renderHistory();
}

function renderHistory() {
    if (history.length === 0) {
        historySection.hidden = true;
        return;
    }
    historySection.hidden = false;
    historyList.innerHTML = "";

    history.forEach((h) => {
        const item = document.createElement("div");
        item.className = "history-item";
        item.innerHTML = `
            <span class="history-emoji">${h.emoji}</span>
            <span class="history-class">${h.label}</span>
            <span class="history-conf mono">${h.confidence}%</span>
            <span class="history-time">${h.time}</span>
        `;
        historyList.appendChild(item);
    });
}

// ── Error Handling ──
function showError(msg) {
    errorMsg.textContent = msg;
    errorMsg.hidden = false;
}

function hideError() {
    errorMsg.hidden = true;
    errorMsg.textContent = "";
}

// ── Examples Gallery ──
async function loadExamples() {
    try {
        const res = await fetch("/examples");
        const data = await res.json();

        if (!data.examples || data.examples.length === 0) {
            examplesEmpty.hidden = false;
            return;
        }

        examplesGrid.innerHTML = "";
        data.examples.forEach((ex) => {
            const card = document.createElement("div");
            card.className = "example-card";
            card.setAttribute("role", "button");
            card.setAttribute("tabindex", "0");
            card.innerHTML = `
                <img src="${ex.url}" alt="${ex.label}" loading="lazy">
                <div class="example-card-label">${ex.label}</div>
            `;
            card.addEventListener("click", () => loadExampleImage(ex.url, ex.label));
            card.addEventListener("keydown", (e) => {
                if (e.key === "Enter") loadExampleImage(ex.url, ex.label);
            });
            examplesGrid.appendChild(card);
        });

    } catch (err) {
        examplesEmpty.hidden = false;
        console.warn("Impossible de charger les exemples:", err);
    }
}

async function loadExampleImage(url, label) {
    hideError();
    try {
        const res = await fetch(url);
        const blob = await res.blob();
        const file = new File([blob], label + ".jpg", { type: blob.type });
        currentFile = file;

        previewImg.src = url;
        showPreview();

        // Auto-analyze
        await runPrediction(file);
    } catch (err) {
        showError("Impossible de charger l'image d'exemple.");
        console.error(err);
    }
}

// ── Webcam ──
const webcamToggleBtn = document.getElementById("webcam-toggle-btn");
const webcamSection = document.getElementById("webcam-section");
const webcamVideo = document.getElementById("webcam-video");
const webcamCanvas = document.getElementById("webcam-canvas");
const webcamCaptureBtn = document.getElementById("webcam-capture-btn");
const webcamStopBtn = document.getElementById("webcam-stop-btn");
const webcamStatusDot = document.getElementById("webcam-status-dot");
const webcamStatusText = document.getElementById("webcam-status-text");

let webcamStream = null;

webcamToggleBtn.addEventListener("click", startWebcam);
webcamStopBtn.addEventListener("click", stopWebcam);
webcamCaptureBtn.addEventListener("click", captureAndAnalyze);

async function startWebcam() {
    hideError();
    try {
        webcamStream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: "environment", width: { ideal: 640 }, height: { ideal: 480 } },
            audio: false,
        });
        webcamVideo.srcObject = webcamStream;

        // Show webcam section, hide upload
        webcamSection.hidden = false;
        uploadSection.querySelector(".drop-zone").style.display = "none";
        uploadSection.querySelector(".upload-alt-actions").style.display = "none";
        previewSection.hidden = true;
        resultsSection.hidden = true;
        loadingSection.hidden = true;

        webcamStatusDot.className = "status-dot status-dot--active";
        webcamStatusText.textContent = "En direct";

    } catch (err) {
        console.error("Webcam error:", err);
        if (err.name === "NotAllowedError") {
            showError("Accès à la caméra refusé. Veuillez autoriser l'accès dans les paramètres du navigateur.");
        } else if (err.name === "NotFoundError") {
            showError("Aucune caméra détectée sur cet appareil.");
        } else {
            showError("Impossible d'accéder à la caméra : " + err.message);
        }
    }
}

function stopWebcam() {
    if (webcamStream) {
        webcamStream.getTracks().forEach((track) => track.stop());
        webcamStream = null;
    }
    webcamVideo.srcObject = null;
    webcamSection.hidden = true;
    uploadSection.querySelector(".drop-zone").style.display = "";
    uploadSection.querySelector(".upload-alt-actions").style.display = "";
}

async function captureAndAnalyze() {
    if (!webcamStream) return;

    // Draw current video frame to canvas
    const video = webcamVideo;
    webcamCanvas.width = video.videoWidth;
    webcamCanvas.height = video.videoHeight;
    const ctx = webcamCanvas.getContext("2d");
    ctx.drawImage(video, 0, 0);

    // Convert canvas to blob
    webcamCanvas.toBlob(async (blob) => {
        if (!blob) {
            showError("Échec de la capture d'image.");
            return;
        }

        const file = new File([blob], "webcam_capture.jpg", { type: "image/jpeg" });
        currentFile = file;

        // Set preview image from canvas
        previewImg.src = webcamCanvas.toDataURL("image/jpeg", 0.92);

        // Stop webcam and run prediction
        stopWebcam();
        showPreview();
        await runPrediction(file);
    }, "image/jpeg", 0.92);
}

// ── Init ──
document.addEventListener("DOMContentLoaded", () => {
    loadExamples();
});
