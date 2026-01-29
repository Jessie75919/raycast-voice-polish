# Makefile for Voice Polish Raycast Extension

# Install system and npm dependencies
ray-install:
	@echo "Installing system dependencies (sox)..."
	@which brew > /dev/null || (echo "Error: Homebrew is not installed. Please install it from https://brew.sh/" && exit 1)
	@which sox > /dev/null || brew install sox
	@echo "Installing npm dependencies..."
	npm install
	@echo "✅ Raycast Transcribe installed successfully!"
	@echo ""
	@echo "To start: make ray-dev"
	@echo "Then set your Gemini API Key in Raycast preferences."

# Start Raycast Transcribe in development mode
ray-dev:
	npm run dev

# Build Raycast Transcribe extension
ray-build:
	npm run build
