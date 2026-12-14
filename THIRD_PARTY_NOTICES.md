# Third-Party Notices

## Core Application (Node.js Server & Frontend)

The core **Chipz.IA Community Edition** server and web interface have **zero third-party npm runtime dependencies**. They rely exclusively on standard **Node.js (>= 24)** built-in modules and browser web standards.

## Optional Document Renderer (`docs-engine/Dockerfile`)

If you choose to build and run the optional isolated document-rendering container (`docs-engine/Dockerfile`), it installs the following open-source Python packages from PyPI inside the container image:

| Package | Version | License | Project URL |
|---|---|---|---|
| `python-docx` | `1.2.0` | MIT License | https://github.com/python-openxml/python-docx |
| `openpyxl` | `3.1.5` | MIT License | https://foss.heptapod.net/openpyxl/openpyxl |
| `python-pptx` | `1.0.2` | MIT License | https://github.com/scanny/python-pptx |
| `reportlab` | `4.4.9` | BSD-3-Clause License | https://www.reportlab.com/opensource/ |

The container base image is `python:3.12-slim` (Python Software Foundation License & Debian packages).

## Brand Assets

- `public/logo.png`: Original Chipz.IA visual identity asset authorized for Chipz.IA Community Edition. Its embedded C2PA Content Credential (`caBX` chunk) reflects AI-assisted creation metadata with no personal user information.

## External AI Provider APIs

Chipz.IA integrates with external official APIs (Google Gemini, Groq, NVIDIA NIM / FLUX.1-dev, Cloudflare Workers AI, and local Ollama) strictly using credentials supplied by the self-hosting operator. Each provider's API usage is governed by that provider's respective Terms of Service and Privacy Policy.
