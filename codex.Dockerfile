FROM node:24-trixie-slim

RUN apt-get update \
    && apt-get install -y git ripgrep \
    && rm -rf /var/lib/apt/lists/*

RUN npm install -g @openai/codex

WORKDIR /workspace

CMD ["codex"]