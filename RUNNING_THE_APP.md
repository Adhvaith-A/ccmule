# 🛡️ How to Run Vectraze

This project contains two ways to view the fraud detection system:
1.  **The Vectraze Dashboard (Main)**: A modern, real-time analytics platform.
2.  **The Streamlit App (Legacy)**: The original Python-based interface.

---

## 🚀 1. How to Launch the Main Dashboard (Easiest)

You can launch the dashboard using the one-click script I created for you.

### Option A: Use Finder (Clickable Shortcut)
1.  Open your project folder in Finder: `/Users/adhvaith/Downloads/CROSS-CHANNEL-MONEY-MULE-DETECTION-main`
2.  Find the file named **`launch.command`**.
3.  **Double-click it.**
4.  A terminal window will open, start the server, and **automatically open your web browser** to `http://localhost:8000`.

### Option B: Use Terminal
If you prefer the command line, just run:
```bash
python3 launch.py
```

---

## 📊 2. (Optional) How to Run the Streamlit Interface
If you want to view the original prototype interface:
1. Open Terminal in the project root.
2. Activate the environment:
   ```bash
   source .venv/bin/activate
   ```
3. Run Streamlit:
   ```bash
   streamlit run frontend/streamlit_app.py
   ```

---

## 🛠️ Troubleshooting

### "Address already in use" (Port 8000)
If the dashboard fails to start because port 8000 is occupied:
1.  Find the process using it: `lsof -i :8000`
2.  Kill it: `kill -9 <PID>` (replace `<PID>` with the number from the first command)
3.  Or simply wait a minute and try again.

### "Module Not Found"
If you see an error about missing libraries (like `fastapi` or `uvicorn`), run this command to fix it:
```bash
source .venv/bin/activate
pip install fastapi uvicorn pandas streamlit
```

---

**Happy hunting for money mules!** 🕵️‍♂️
