# NERIAI — no-provider-key browser AI

This is a renamed version of the browser-based AI starter. The website branding is **NERIAI**, with a simple original vector logo drawn using inline SVG (not an image file).

## Features
- Runs Qwen2.5 0.5B Instruct locally in the visitor's browser through WebLLM.
- No OpenAI, Gemini, Groq or other model-provider API key.
- Short conversation history in the current page session.
- Reads TXT, MD, CSV, JSON, PDF and DOCX files in the browser.
- Optional Wikipedia lookup with clickable sources.
- Can be hosted as a static GitHub Pages site.

## Publish on GitHub Pages
1. Extract the ZIP.
2. Upload `index.html` and the `assets` folder to the root of your GitHub repository.
3. Commit the changes.
4. Open **Settings → Pages**.
5. Choose **Deploy from a branch**, select your main branch and `/ (root)`, then save.
6. Open the published Pages URL after deployment completes.

## Limitations
- This is not ChatGPT-level intelligence. Qwen2.5 0.5B is a small model.
- The model runs on each visitor's own device using WebGPU. Device speed and browser compatibility vary.
- First-time model download can be large. Keep the tab open while it downloads.
- Web lookup searches Wikipedia only, not the whole internet.
- Uploaded files are processed in the browser and are not sent to your server by this app.
- A public site does not provide unlimited free cloud AI. This design avoids a shared AI server by using each visitor's device.
- Test on the devices and browsers your audience uses before sharing widely.

## Technical references
- WebLLM: https://webllm.mlc.ai/
- WebLLM GitHub: https://github.com/mlc-ai/web-llm
