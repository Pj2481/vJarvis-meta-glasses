# Troubleshooting

- **Port 3000 is busy.** Set `VISIONCORE_PORT=3100` in the local environment, restart and open `http://localhost:3100`.
- **The dashboard says Locked.** Enter the token configured on the server. For reverse proxies, preserve the original host and set the expected public hostname.
- **OpenAI is missing.** Put the API key in the server environment or the ignored `visioncore/.env` file used by the launch scripts. Restart and reload. HTTP 401 from OpenAI means check the project key. Check account billing and quotas for HTTP 429. HTTP 400 or 404 can indicate a model or modality unsupported by the project.
- **Camera unavailable.** Open via HTTPS or localhost and grant permission. Check OS camera controls and close other applications holding the camera. If the attachment is rejected, attach a fresh frame.
- **Dictation is disabled or fails.** Use a browser with Web Speech recognition, allow microphone access and check browser service availability. Type any turn if recognition is unavailable. Your browser may use an online speech service.
- **Unexpected fallback.** Check the active model's declared modalities, the optional fallback and the terminal's structured attempt log. Select **Off** to use one model only.
- **The native build cannot sign.** Match the bundle ID, team and capabilities across Xcode, the provisioning profile and Meta configuration. Verify the selected installed Xcode version and that the certificate's private key is present.
- **Glasses are missing from the native app.** Verify Meta AI Bluetooth pairing, tester/developer onboarding, camera permission and DAT compatibility with your glasses model and firmware. Switch to the iPhone camera to isolate the problem.
