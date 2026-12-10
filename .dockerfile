# Worker « Mes prévisions annuelles » — Hugging Face Spaces (SDK Docker)
# Versions identiques à .github/workflows/worker.yml :
#   Piper 2023.11.14-2 ; voix fr_FR-siwis-medium révision v1.0.0
FROM node:20-bookworm-slim

ENV DEBIAN_FRONTEND=noninteractive

# Python 3, Chromium (ses bibliothèques système sont installées par apt) et polices pour le PDF
RUN apt-get update && apt-get install -y --no-install-recommends \
      python3 chromium ca-certificates curl fonts-liberation \
    && rm -rf /var/lib/apt/lists/*

# Piper TTS
ARG PIPER_VERSION=2023.11.14-2
RUN curl -fsSL -o /tmp/piper.tar.gz \
      https://github.com/rhasspy/piper/releases/download/${PIPER_VERSION}/piper_linux_x86_64.tar.gz \
    && mkdir -p /opt/piper \
    && tar -xzf /tmp/piper.tar.gz -C /opt \
    && rm /tmp/piper.tar.gz \
    && chmod +x /opt/piper/piper \
    && test -x /opt/piper/piper

# Voix française siwis (modèle ONNX + configuration), révision v1.0.0
ARG PIPER_VOICE_REV=v1.0.0
RUN mkdir -p /app/models \
    && curl -fsSL -o /app/models/fr_FR-siwis-medium.onnx \
       https://huggingface.co/rhasspy/piper-voices/resolve/${PIPER_VOICE_REV}/fr/fr_FR/siwis/medium/fr_FR-siwis-medium.onnx \
    && curl -fsSL -o /app/models/fr_FR-siwis-medium.onnx.json \
       https://huggingface.co/rhasspy/piper-voices/resolve/${PIPER_VOICE_REV}/fr/fr_FR/siwis/medium/fr_FR-siwis-medium.onnx.json \
    && test -s /app/models/fr_FR-siwis-medium.onnx

# Hugging Face exige un utilisateur non root
RUN useradd -m -u 1000 user

WORKDIR /app

# Installation des dépendances AVANT de passer NODE_ENV en production :
# tsx est une devDependency, nécessaire au lancement.
COPY package*.json ./
RUN npm ci

COPY . .
RUN chown -R user:user /app

ENV NODE_ENV=production \
    PORT=7860 \
    PIPER_BIN=/opt/piper/piper \
    PIPER_MODEL_PATH=/app/models/fr_FR-siwis-medium.onnx \
    CHROME_PATH=/usr/bin/chromium \
    PYTHON_BIN=python3

USER user
EXPOSE 7860

CMD ["npx", "tsx", "worker/index.ts"]
