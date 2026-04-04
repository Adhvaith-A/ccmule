import os

file_path = "frontend/sentinel/app.js"
with open(file_path, "r") as f:
    code = f.read()

replacements = [
    ("var(--cyan)", "var(--accent)"),
    ("var(--yellow)", "var(--warning)"),
    ("var(--orange)", "var(--warning)"),
    ("var(--red)", "var(--danger)"),
    ("var(--green)", "var(--success)"),
    ("#00c8ff", "#2563EB")
]

for old, new in replacements:
    code = code.replace(old, new)

with open(file_path, "w") as f:
    f.write(code)

print("Done")
