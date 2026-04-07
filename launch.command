#!/bin/bash

# --- Sentinel-Fin Dashboard Launcher ---

# 1. Change directory to the script's location (the project root)
cd "$(dirname "$0")"

# 2. Add some visual flair to the terminal
echo "--------------------------------------------------------"
echo "           🛡️ VECTRAZE FRAUD DETECTION PLATFORM 🛡️"
echo "--------------------------------------------------------"

# 3. Use the Python script to handle everything
# It will activate the env, start the server, and open the browser.
python3 launch.py

# 4. Wait for user input if it crashes, so the window doesn't disappear
if [ $? -ne 0 ]; then
    echo "--------------------------------------------------------"
    echo "❌ Error detected. Check the warnings above."
    echo "Press Enter to close this window."
    read -n 1 -s
fi
