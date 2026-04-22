"""
🌿 Détection de Maladies des Plantes — Serveur Flask
=====================================================
Charge le modèle MobileNetV2 (best_mobilenet.keras) et expose une API REST
pour la classification d'images de feuilles en 10 classes.
"""

import os
import sys
import io

# Fix Windows console encoding for emoji
if sys.platform == 'win32':
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')
    sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding='utf-8', errors='replace')


import time
import numpy as np
import cv2
from pathlib import Path
from flask import Flask, request, jsonify, render_template, send_from_directory

# TensorFlow — import silencieux
os.environ["TF_CPP_MIN_LOG_LEVEL"] = "2"
import tensorflow as tf
from tensorflow.keras.applications.mobilenet_v2 import preprocess_input

# ── Configuration ──────────────────────────────────────────────
APP_DIR = Path(__file__).resolve().parent
MODEL_PATH = APP_DIR / "best_mobilenet.keras"
SAMPLE_DIR = APP_DIR / "sample_images"
IMG_SIZE = (128, 128)
MAX_FILE_SIZE = 10 * 1024 * 1024  # 10 Mo

# Les 10 classes dans l'ordre du label_encoder (alphabétique)
SELECTED_CLASSES = [
    "Apple___Cedar_apple_rust",
    "Apple___healthy",
    "Corn_(maize)___Common_rust_",
    "Corn_(maize)___healthy",
    "Grape___Black_rot",
    "Grape___healthy",
    "Potato___Early_blight",
    "Potato___healthy",
    "Tomato___Tomato_Yellow_Leaf_Curl_Virus",
    "Tomato___healthy",
]

CLASS_LABELS_FR = [
    "Pomme — Rouille",
    "Pomme — Saine",
    "Maïs — Rouille",
    "Maïs — Sain",
    "Raisin — Pourriture noire",
    "Raisin — Sain",
    "P. de terre — Alternariose",
    "P. de terre — Saine",
    "Tomate — TYLCV",
    "Tomate — Saine",
]

CLASS_EMOJIS = [
    "🍎", "🍎", "🌽", "🌽", "🍇", "🍇", "🥔", "🥔", "🍅", "🍅"
]

# Identifier les classes saines
HEALTHY_INDICES = {i for i, name in enumerate(SELECTED_CLASSES) if "healthy" in name.lower()}

# ── Chargement du modèle ──────────────────────────────────────
print("[*] Chargement du modele MobileNetV2...")
t0 = time.time()
model = tf.keras.models.load_model(str(MODEL_PATH))
print(f"[OK] Modele charge en {time.time() - t0:.1f}s")

# ── Application Flask ─────────────────────────────────────────
app = Flask(__name__, static_folder="static", template_folder="templates")
app.config["MAX_CONTENT_LENGTH"] = MAX_FILE_SIZE


@app.route("/")
def index():
    """Page d'accueil."""
    return render_template("index.html")


@app.route("/predict", methods=["POST"])
def predict():
    """Reçoit une image, exécute l'inférence, retourne les probabilités."""
    # ── Validation ──
    if "image" not in request.files:
        return jsonify({"success": False, "error": "Aucune image reçue."}), 400

    file = request.files["image"]
    if file.filename == "":
        return jsonify({"success": False, "error": "Nom de fichier vide."}), 400

    allowed_ext = {".jpg", ".jpeg", ".png", ".webp", ".bmp"}
    ext = Path(file.filename).suffix.lower()
    if ext not in allowed_ext:
        return jsonify({
            "success": False,
            "error": f"Format non supporté ({ext}). Utilisez : {', '.join(allowed_ext)}"
        }), 400

    try:
        # ── Lecture de l'image ──
        file_bytes = file.read()
        np_arr = np.frombuffer(file_bytes, np.uint8)
        img_bgr = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)

        if img_bgr is None:
            return jsonify({"success": False, "error": "Image illisible ou corrompue."}), 400

        # ── Preprocessing (identique au notebook) ──
        img_resized = cv2.resize(img_bgr, IMG_SIZE, interpolation=cv2.INTER_AREA)
        img_rgb = cv2.cvtColor(img_resized, cv2.COLOR_BGR2RGB)
        img_float = img_rgb.astype(np.float32)
        img_preprocessed = preprocess_input(img_float)  # → [-1, 1]
        batch = np.expand_dims(img_preprocessed, axis=0)

        # ── Inférence ──
        t_start = time.time()
        preds = model.predict(batch, verbose=0)
        inference_ms = (time.time() - t_start) * 1000

        probs = preds[0].tolist()

        # ── Construction de la réponse ──
        predictions = []
        for i in range(len(SELECTED_CLASSES)):
            predictions.append({
                "class": SELECTED_CLASSES[i],
                "label_fr": CLASS_LABELS_FR[i],
                "emoji": CLASS_EMOJIS[i],
                "probability": round(probs[i], 6),
                "is_healthy": i in HEALTHY_INDICES,
            })

        # Trier par probabilité décroissante
        predictions.sort(key=lambda x: x["probability"], reverse=True)
        top = predictions[0]

        return jsonify({
            "success": True,
            "predictions": predictions,
            "top_class": top["label_fr"],
            "top_emoji": top["emoji"],
            "confidence": top["probability"],
            "is_healthy": top["is_healthy"],
            "inference_time_ms": round(inference_ms, 1),
        })

    except Exception as e:
        return jsonify({"success": False, "error": f"Erreur serveur : {str(e)}"}), 500


@app.route("/examples")
def list_examples():
    """Liste les images d'exemple disponibles."""
    if not SAMPLE_DIR.exists():
        return jsonify({"examples": []})

    examples = []
    for img_file in sorted(SAMPLE_DIR.iterdir()):
        if img_file.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp"}:
            # Deviner la classe à partir du nom de fichier
            stem = img_file.stem.lower()
            label = stem.replace("_", " ").title()
            examples.append({
                "filename": img_file.name,
                "label": label,
                "url": f"/sample_images/{img_file.name}",
            })

    return jsonify({"examples": examples})


@app.route("/sample_images/<path:filename>")
def serve_sample(filename):
    """Sert les images d'exemple."""
    return send_from_directory(str(SAMPLE_DIR), filename)


# ── Point d'entrée ────────────────────────────────────────────
if __name__ == "__main__":
    print("\n--- Detection de Maladies des Plantes ---")
    print("    http://localhost:5000\n")
    app.run(host="0.0.0.0", port=5000, debug=False)
