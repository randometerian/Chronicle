#!/usr/bin/env bash
# ============================================================
# Chronicle — llama.cpp server setup & launch script
# ============================================================

set -e

MODEL_PATH="${1:-./model.gguf}"
PORT="${2:-8080}"
CTX_SIZE="${3:-8192}"
GPU_LAYERS="${4:-0}"

LLAMA_DIR="$HOME/.chronicle/llama.cpp"

echo ""
echo "╔══════════════════════════════════════════╗"
echo "║          Chronicle — LLM Server             ║"
echo "╚══════════════════════════════════════════╝"
echo ""

# ── Check for model file ──
if [ ! -f "$MODEL_PATH" ]; then
  echo "❌ Model not found at: $MODEL_PATH"
  echo ""
  echo "Usage: ./start-ai-server.sh [model_path] [port] [ctx_size] [gpu_layers]"
  echo "Example: ./start-ai-server.sh ~/Desktop/Ai/huihui-ai_QwQ-32B-abliterated-Q4_K_M.gguf"
  exit 1
fi

# ── Check/install llama.cpp ──
if command -v llama-server &> /dev/null; then
  LLAMA_SERVER="llama-server"
  echo "✓ Found llama-server in PATH"
elif [ -f "$LLAMA_DIR/build/bin/llama-server" ]; then
  LLAMA_SERVER="$LLAMA_DIR/build/bin/llama-server"
  echo "✓ Found llama-server at $LLAMA_SERVER"
else
  echo "📦 llama.cpp not found — building from source..."

  if ! command -v cmake &> /dev/null; then
    echo "Installing cmake..."
    if command -v pacman &> /dev/null; then
      sudo pacman -S --noconfirm cmake base-devel
    elif command -v apt-get &> /dev/null; then
      sudo apt-get install -y cmake build-essential
    elif command -v brew &> /dev/null; then
      brew install cmake
    else
      echo "❌ Please install cmake manually"
      exit 1
    fi
  fi

  mkdir -p "$HOME/.chronicle"
  cd "$HOME/.chronicle"

  if [ ! -d "llama.cpp" ]; then
    git clone https://github.com/ggerganov/llama.cpp.git
  fi

  cd llama.cpp
  git pull

  mkdir -p build && cd build

  # Detect GPU
  if command -v nvcc &> /dev/null; then
    echo "🎮 NVIDIA GPU detected — building with CUDA support..."
    cmake .. -DGGML_CUDA=ON -DCMAKE_BUILD_TYPE=Release
    GPU_LAYERS=99
  elif command -v rocminfo &> /dev/null; then
    echo "🎮 AMD GPU detected — building with ROCm support..."
    cmake .. -DGGML_HIPBLAS=ON -DCMAKE_BUILD_TYPE=Release
    GPU_LAYERS=99
  elif [[ "$OSTYPE" == "darwin"* ]]; then
    echo "🍎 macOS detected — building with Metal support..."
    cmake .. -DGGML_METAL=ON -DCMAKE_BUILD_TYPE=Release
    GPU_LAYERS=99
  else
    echo "🖥️  Building CPU-only..."
    cmake .. -DCMAKE_BUILD_TYPE=Release
  fi

  cmake --build . --config Release -j$(nproc 2>/dev/null || echo 4)
  LLAMA_SERVER="$LLAMA_DIR/build/bin/llama-server"
  echo "✓ llama.cpp built successfully"
fi

# ── Check available RAM and warn ──
AVAILABLE_MB=$(free -m 2>/dev/null | awk '/^Mem:/{print $7}' || echo "0")
echo ""
echo "💾 Available RAM: ${AVAILABLE_MB} MB"

if [ "$AVAILABLE_MB" -lt 10000 ] 2>/dev/null; then
  echo "⚠️  Warning: Less than 10GB free RAM detected."
  echo "   The 32B Q4 model needs ~20GB. Consider:"
  echo "   - Closing other applications"
  echo "   - Using a smaller model (7B or 13B)"
  echo "   - Using a smaller context: ./start-ai-server.sh [model] 8080 4096"
  echo ""
fi

# ── Launch server ──
echo "🚀 Starting AI server..."
echo "   Model:      $MODEL_PATH"
echo "   Port:       $PORT"
echo "   Context:    $CTX_SIZE tokens"
echo "   GPU Layers: $GPU_LAYERS"
echo ""
echo "The app should connect to: http://localhost:$PORT"
echo "Press Ctrl+C to stop the server."
echo ""

"$LLAMA_SERVER" \
  --model "$MODEL_PATH" \
  --port "$PORT" \
  --ctx-size "$CTX_SIZE" \
  --n-gpu-layers "$GPU_LAYERS" \
  --host 127.0.0.1 \
  --threads "$(nproc 2>/dev/null || echo 8)" \
  --batch-size 256 \
  --parallel 1 \
  --no-mmap
