import re
import subprocess
import os
import sys

def verify_html_js(file_path):
    with open(file_path, 'r') as f:
        content = f.read()

    # Extract JS content between <script> tags
    # We only care about the main logic script, usually the last one or largest one
    # Simple regex to grab all script content
    scripts = re.findall(r'<script>(.*?)</script>', content, re.DOTALL)
    
    if not scripts:
        print("No script tags found.")
        return

    print(f"Found {len(scripts)} script blocks.")
    
    for i, script in enumerate(scripts):
        # Skip empty or white-space only scripts
        if not script.strip():
            continue
            
        temp_js_path = f"temp_verify_{i}.js"
        with open(temp_js_path, 'w') as f:
            f.write(script)
            
        print(f"Verifying Header/Logic Block {i}...")
        try:
            # node --check checks syntax without executing
            result = subprocess.run(['node', '--check', temp_js_path], capture_output=True, text=True)
            if result.returncode == 0:
                print(f"Block {i}: SYNTAX OK")
            else:
                print(f"Block {i}: SYNTAX ERROR")
                print(result.stderr)
        except Exception as e:
            print(f"Error running node check: {e}")
        finally:
            if os.path.exists(temp_js_path):
                os.remove(temp_js_path)

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python3 verify_js.py <html_file>")
        sys.exit(1)
    
    verify_html_js(sys.argv[1])
