# Worker HTTP « Mes prévisions annuelles » — Hugging Face Spaces (SDK Docker) ou tout hébergeur Docker.
# Les versions de Piper et de la voix doivent rester identiques à celles de .github/workflows/worker.yml.
FROM node:20-bookworm-slim

ENV DEBIAN_FRONTEND=noninteractive

# Chromium et Python 3 ; les bibliothèques système de Chromium sont installées automatiquement par apt.
RUN apt-get update && apt-get install -y --no-install-recommends \
      python3 chromium ca-certificates curl fonts-liberation \
    && rm -rf /var/lib/apt/lists/*

# Piper TTS (même version que le workflow GitHub Actions)
ARG PIPER_VERSION=2023.11.14-2
RUN curl -fsSL -o /tmp/piper.tar.gz \
      https://github.com/rhasspy/piper/releases/download/${PIPER_VERSION}/piper_linux_x86_64.tar.gz \
    && mkdir -p /opt/piper \
    && tar -xzf /tmp/piper.tar.gz -C /opt/piper --strip-components=1 \
    && chmod +x /opt/piper/piper \
    && rm /tmp/piper.tar.gz

# Voix française siwis (même révision que le workflow GitHub Actions)
RUN mkdir -p /app/models \
    && curl -fsSL -o /app/models/fr_FR-siwis-medium.onnx \
       https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0/fr/fr_FR/siwis/medium/fr_FR-siwis-medium.onnx \
    && curl -fsSL -o /app/models/fr_FR-siwis-medium.onnx.json \
       https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0/fr/fr_FR/siwis/medium/fr_FR-siwis-medium.onnx.json

# Utilisateur non root (exigé par Hugging Face Spaces)
RUN useradd -m -u 1000 user

WORKDIR /app

# Installation avant de fixer NODE_ENV : les devDependencies (dont tsx) sont nécessaires au lancement.
COPY package*.json ./
RUN npm ci

COPY . .
RUN chown -R user:user /app

ENV NODE_ENV=production \
    PORT=7860 \
    PIPER_BIN=/opt/piper/piper \
    PIPER_MODEL_PATH=/app/models/fr_FR-siwis-medium.onnx \
    CHROME_PATH=/usr/bin/chromium \
    PYTHON_BIN=python3 \
    PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true

USER user
EXPOSE 7860

CMD ["npm", "run", "worker"]
