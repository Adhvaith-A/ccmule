import os
import subprocess
import webbrowser
import time
import sys
import threading

def open_browser():
    """Wait for the server to start, then open the browser."""
    time.sleep(3)
    print("\n🌐 Opening your web browser to http://localhost:8000 ...")
    webbrowser.open("http://localhost:8000")

def main():
    # Get the absolute path of the project directory
    project_root = os.path.dirname(os.path.abspath(__file__))
    os.chdir(project_root)

    # 1. Determine the path to the virtual environment python
    # We prioritize the local .venv for consistency
    venv_python = os.path.join(project_root, ".venv", "bin", "python")
    if not os.path.exists(venv_python):
        print("⚠️ Warning: Local .venv not found. Using system python.")
        venv_python = sys.executable
    
    # 2. Prepare the command
    # We use uvicorn to run the FastAPI app defined in backend/api.py
    cmd = [
        venv_python, "-m", "uvicorn", 
        "backend.api:app", 
        "--host", "127.0.0.1", 
        "--port", "8000"
    ]
    
    print("-" * 50)
    print("🚀 VECTRAZE: CROSS-CHANNEL FRAUD DETECTION")
    print("-" * 50)
    print(f"Directory: {project_root}")
    print("Dashboard: http://localhost:8000")
    print("Press Ctrl+C to stop the server.")
    print("-" * 50)

    # 3. Start browser opener thread
    threading.Thread(target=open_browser, daemon=True).start()
    
    # 4. Run the FastAPI server
    try:
        # We run it as a subprocess so it can be easily stopped with Ctrl+C
        subprocess.run(cmd, check=True)
    except KeyboardInterrupt:
        print("\n\n👋 Sentinel-Fin has been stopped. See you next time!")
    except Exception as e:
        print(f"\n❌ Error starting the server: {e}")
        print("\nTip: Make sure you have installed the dependencies first:")
        print("    pip install fastapi uvicorn pandas")

if __name__ == "__main__":
    main()
