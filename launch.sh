#!/usr/bin/env bash
# ══════════════════════════════════════════
#   Chronicle — One-click launcher
# ══════════════════════════════════════════

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
MODEL_PATH="${1:-}"

echo ""
echo "╔══════════════════════════════════════════╗"
echo "║        Chronicle             ║"
echo "╚══════════════════════════════════════════╝"
echo ""

# ── Install npm deps if needed ──
if [ ! -d "$DIR/node_modules" ]; then
  echo "📦 Installing dependencies (first run only)..."
  cd "$DIR" && npm install
fi

# ── Find model automatically ──
if [ -z "$MODEL_PATH" ]; then
  for path in "$HOME/Desktop/Ai" "$HOME/Desktop" "$HOME/Downloads" "$HOME" "$DIR"; do
    FOUND=$(find "$path" -maxdepth 2 -name "*.gguf" 2>/dev/null | head -1)
    if [ -n "$FOUND" ]; then MODEL_PATH="$FOUND"; break; fi
  done
fi

# ── Start AI server in background ──
AI_PID=""
if [ -n "$MODEL_PATH" ]; then
  LLAMA_SERVER=""
  if command -v llama-server &>/dev/null; then
    LLAMA_SERVER="llama-server"
  elif [ -f "$HOME/.chronicle/llama.cpp/build/bin/llama-server" ]; then
    LLAMA_SERVER="$HOME/.chronicle/llama.cpp/build/bin/llama-server"
  fi

  if [ -n "$LLAMA_SERVER" ]; then
    echo "🤖 Starting AI server: $(basename "$MODEL_PATH")"
    "$LLAMA_SERVER" \
      --model "$MODEL_PATH" \
      --port 8080 \
      --ctx-size 4096 \
      --n-gpu-layers 0 \
      --host 127.0.0.1 \
      --threads "$(nproc 2>/dev/null || echo 8)" \
      --batch-size 256 \
      --no-repack \
      --log-disable \
      &
    AI_PID=$!
    echo "✓ AI server starting (PID $AI_PID)"
  fi
else
  echo "⚠️  No model found — configure AI in Settings once the app opens"
fi

# ── Build Electron main/preload ──
echo "⚙️  Building Electron process..."
cd "$DIR"
node build-electron.mjs
if [ $? -ne 0 ] || [ ! -f "$DIR/dist-electron/main.cjs" ]; then
  echo "❌ Electron build failed"
  kill $AI_PID 2>/dev/null
  exit 1
fi
echo "✓ Built"

# ── Start Vite renderer in background ──
echo "⚙️  Starting renderer dev server..."
npm run dev &
VITE_PID=$!

# ── Wait for Vite to actually respond ──
echo -n "⏳ Waiting for Vite..."
for i in $(seq 1 30); do
  if curl -s -o /dev/null http://localhost:5173; then
    echo " ready!"
    break
  fi
  sleep 1
  echo -n "."
done
echo ""

# ── Launch Electron ──
echo "🎮 Launching Chronicle..."
NODE_ENV=development "$DIR/node_modules/.bin/electron" "$DIR"

# ── Cleanup on exit ──
echo ""
echo "Shutting down..."
kill $VITE_PID 2>/dev/null
kill $AI_PID 2>/dev/null
wait $VITE_PID 2>/dev/null
wait $AI_PID 2>/dev/null
echo "Goodbye!"
